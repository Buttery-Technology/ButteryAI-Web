export function deleteNodeTitle(name: string): string {
  return `Delete \u201C${name}\u201D?`;
}

export const DELETE_NODE_MESSAGE = "This removes the node from this workspace.";

export function deleteNodeFailure(name: string): string {
  return `Couldn\u2019t delete \u201C${name}\u201D`;
}

export function deleteNodeError(name: string, message: string): string {
  const detail = message.trim();
  return detail ? `${deleteNodeFailure(name)}: ${detail}` : deleteNodeFailure(name);
}
