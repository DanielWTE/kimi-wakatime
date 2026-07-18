// Extract file paths from Kimi Code hook payloads.
import { isAbsolute, resolve } from 'node:path';

// Tool input fields that may carry the target file path,
// depending on the tool (Edit/Write use `path`).
const PATH_FIELDS = ['path', 'file_path', 'filePath', 'target_file', 'filename'];

/**
 * Extract the edited/written file path from a PostToolUse tool_input object.
 * Returns an absolute path, or null if no path was found.
 */
export function extractFilePath(toolInput, cwd) {
  if (!toolInput || typeof toolInput !== 'object') return null;
  for (const field of PATH_FIELDS) {
    const value = toolInput[field];
    if (typeof value === 'string' && value.length > 0) {
      return isAbsolute(value) ? value : resolve(cwd, value);
    }
  }
  return null;
}
