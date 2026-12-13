import { useState, type FormEvent } from 'react';
import type { Profile, Project } from '../lib/database.types';
import { createProject, deleteProject, renameProject, setProjectArchived } from '../lib/projects';
import { Sheet, TopBar } from '../components/Sheet';
import { ConfirmButton } from '../components/ConfirmButton';
import { Notice } from '../components/ui';

/** New project (admins), or rename / archive (admins) / delete (account owners). */
export function ProjectSheet({ project, me, onClose, onDone }: {
  project: Project | null;
  me: Profile;
  onClose: () => void;
  onDone: (created?: Project) => void;
}) {
  const [name, setName] = useState(project?.name ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function run(label: string, fn: () => Promise<Project | void>) {
    setError('');
    setBusy(label);
    try {
      const out = await fn();
      onDone(out ?? undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    void run('Saving…', () => (project ? renameProject(project.id, name) : createProject(name)));
  };

  return (
    <Sheet label={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={save}>
        <TopBar
          left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>}
          title={project ? 'Edit Project' : 'New Project'}
          right={<button type="submit" className="linkbtn strong" disabled={!!busy || !name.trim()}>{project ? 'Save' : 'Create'}</button>}
        />
        <div className="field">
          <label htmlFor="pname">Project name</label>
          <input id="pname" autoFocus maxLength={200} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ulysses Phase 2" />
        </div>
      </form>
      <Notice kind="error">{error}</Notice>
      {busy && <Notice kind="info">{busy}</Notice>}

      {project && (
        <>
          <button
            type="button"
            className="btn alt"
            disabled={!!busy}
            onClick={() => void run('Saving…', () => setProjectArchived(project.id, !project.archived))}
          >
            {project.archived ? 'Restore from archive' : 'Archive project'}
          </button>
          <p className="hint">
            {project.archived
              ? 'Puts it back in everyone’s project list.'
              : 'Moves it under “Archived projects” for everyone. Nothing is deleted, and it can be restored.'}
          </p>
          {me.role === 'owner' && (
            <>
              <ConfirmButton
                confirmText="Tap again: delete everything in this project"
                onConfirm={() =>
                  void run('Deleting…', () =>
                    deleteProject(project.id, (done, total) => setBusy(`Deleting photos… ${done} of ${total}`)),
                  )
                }
              >
                Delete project
              </ConfirmButton>
              <p className="hint">Permanently deletes “{project.name}” with all its reports, notes, near misses and photos. This can’t be undone.</p>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
