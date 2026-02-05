import * as vscode from 'vscode';
import * as path from 'path';

export class SpriteSheetEditorProvider implements vscode.CustomReadonlyEditorProvider {

    public static register(context: vscode.ExtensionContext): vscode.Disposable {
        const provider = new SpriteSheetEditorProvider(context);
        const providerRegistration = vscode.window.registerCustomEditorProvider(SpriteSheetEditorProvider.viewType, provider);
        return providerRegistration;
    }

    public static readonly viewType = 'spriteCutter.editor';

    constructor(
        private readonly context: vscode.ExtensionContext
    ) { }

    async openCustomDocument(
        uri: vscode.Uri,
        openContext: vscode.CustomDocumentOpenContext,
        token: vscode.CancellationToken
    ): Promise<vscode.CustomDocument> {
        return { uri, dispose: () => { } };
    }

    async resolveCustomEditor(
        document: vscode.CustomDocument,
        webviewPanel: vscode.WebviewPanel,
        _token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this.context.extensionUri, 'media'),
                vscode.Uri.file(path.dirname(document.uri.fsPath))
            ]
        };

        webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, document.uri);

        webviewPanel.webview.onDidReceiveMessage(e => {
            switch (e.type) {
                case 'saveAtlas':
                    this.saveAtlas(e.data, document.uri);
                    return;
            }
        });

        // Try to load existing JSON
        this.loadExistingData(webviewPanel.webview, document.uri);
    }

    private getHtmlForWebview(webview: vscode.Webview, imageUri: vscode.Uri): string {
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'media', 'editor.js'));
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'media', 'editor.css'));

        // Helper to load the image within the webview
        // We need to convert the file URI to a webview URI so it can be loaded in an img tag
        const imageWebviewUri = webview.asWebviewUri(imageUri);

        return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} blob: data:; style-src ${webview.cspSource}; script-src ${webview.cspSource};">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Sprite Editor</title>
                <link href="${styleUri}" rel="stylesheet" />
            </head>
            <body>
                <div class="toolbar">
                    <button id="save-btn" disabled>Save Selection</button>
                    <span id="coordinates">Selection: None</span>
                </div>
                <div class="editor-container">
                    <div class="canvas-wrapper">
                         <img id="source-image" src="${imageWebviewUri}" />
                    </div>
                    <canvas id="selection-canvas"></canvas>
                </div>
                <script src="${scriptUri}"></script>
            </body>
            </html>`;
    }

    private async loadExistingData(webview: vscode.Webview, imageUri: vscode.Uri) {
        try {
            const dir = path.dirname(imageUri.fsPath);
            const name = path.basename(imageUri.fsPath, path.extname(imageUri.fsPath));
            const jsonPath = path.join(dir, `${name}.json`);
            const jsonUri = vscode.Uri.file(jsonPath);

            const data = await vscode.workspace.fs.readFile(jsonUri);
            const content = Buffer.from(data).toString('utf8');
            const json = JSON.parse(content);

            webview.postMessage({
                type: 'loadSelections',
                data: json.regions
            });
        } catch (e) {
            // No JSON found, that's fine.
        }
    }

    private async saveAtlas(data: any[], sourceUri: vscode.Uri) {
        // Save as [filename].json in the same directory
        const dir = path.dirname(sourceUri.fsPath);
        const name = path.basename(sourceUri.fsPath, path.extname(sourceUri.fsPath));
        const jsonPath = path.join(dir, `${name}.json`);
        const jsonUri = vscode.Uri.file(jsonPath);

        // Structured output
        const output = {
            image: path.basename(sourceUri.fsPath),
            regions: data
        };

        const content = JSON.stringify(output, null, 4);
        const buf = Buffer.from(content, 'utf8');

        await vscode.workspace.fs.writeFile(jsonUri, buf as any);
        vscode.window.showInformationMessage(`Atlas saved to ${path.basename(jsonUri.fsPath)}`);
    }
}
