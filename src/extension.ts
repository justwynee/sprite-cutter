import * as vscode from 'vscode';
import { SpriteSheetEditorProvider } from './spriteSheetEditor';

export function activate(context: vscode.ExtensionContext) {
    // Register our custom editor provider
    context.subscriptions.push(SpriteSheetEditorProvider.register(context));

    context.subscriptions.push(vscode.commands.registerCommand('spriteCutter.openEditor', (uri: vscode.Uri) => {
        vscode.commands.executeCommand('vscode.openWith', uri, SpriteSheetEditorProvider.viewType);
    }));
}
