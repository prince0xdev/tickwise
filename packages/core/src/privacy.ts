import type { Heartbeat, Privacy } from './types.ts';

export const DEFAULT_PRIVACY: Privacy = {
  hide_file_names: false, hide_folder_names: false, hide_branch_names: false, hide_project_names: false, include: [], exclude: [],
};

function matches(patterns: readonly string[], path: string): boolean {
  return patterns.some((pattern) => {
    try {
      return new RegExp(pattern, 'i').test(path);
    } catch {
      return false;
    }
  });
}

/** `include` wins over `exclude`. */
export function isTracked(path: string, privacy: Privacy): boolean {
  return matches(privacy.include, path) || !matches(privacy.exclude, path);
}

/** The name of a project that may leave the computer: masked if asked, `null` if its folder is excluded. */
export function maskProject(folder: string, name: string, privacy: Privacy): string | null {
  if (!isTracked(`${folder.replaceAll('\\', '/')}/`, privacy)) return null;
  return privacy.hide_project_names ? 'Projet masqué' : name;
}

/** Masks a heartbeat on the computer, before sending. Returns `null` if it must not leave. */
export function applyPrivacy(heartbeat: Heartbeat, privacy: Privacy): Heartbeat | null {
  if (!isTracked(heartbeat.entity, privacy)) return null;

  // A site has no folder or file extension: we hide its whole name.
  const project = privacy.hide_project_names && heartbeat.project ? 'Projet masqué' : heartbeat.project;
  if (heartbeat.type === 'domain') return { ...heartbeat, entity: privacy.hide_file_names ? 'masqué' : heartbeat.entity, project };

  const separator = Math.max(heartbeat.entity.lastIndexOf('/'), heartbeat.entity.lastIndexOf('\\'));
  const folder = heartbeat.entity.slice(0, separator + 1);
  const file = heartbeat.entity.slice(separator + 1);
  const dot = file.lastIndexOf('.');
  const extension = dot > 0 ? file.slice(dot) : '';

  const visibleFolder = privacy.hide_folder_names || privacy.hide_file_names ? '' : folder;
  const visibleFile = privacy.hide_file_names ? `masqué${extension}` : file;

  return {
    ...heartbeat,
    entity: visibleFolder + visibleFile,
    branch: privacy.hide_branch_names ? null : heartbeat.branch,
    project,
  };
}
