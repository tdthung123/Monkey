import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Modal, SelectField, Switch, TextField } from '@/design-system';
import { childrenQuery } from '@/services/api/queries';
import { toApiError } from '@/services/api/errors';
import type { ClassroomPreview, ConnectInput, Scopes } from '@/services/api/types';

/**
 * S-29: confirm a classroom connection. The parent picks the child and what the teacher
 * may see, in plain words; progress is on by default, details and assigning are opt-in.
 */
export function ConnectDialog({
  open,
  preview,
  onClose,
  onConfirm,
}: {
  open: boolean;
  preview: ClassroomPreview | null;
  onClose: () => void;
  onConfirm: (input: ConnectInput) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const children = useQuery(childrenQuery);
  const active = (children.data ?? []).filter((c) => c.status === 'active');
  const [childId, setChildId] = useState('');
  const [nameInClass, setNameInClass] = useState('');
  const [scopes, setScopes] = useState<Scopes>({
    can_view_progress: true,
    can_view_details: false,
    can_assign: true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = childId || active[0]?.id || '';

  const submit = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm({ child_id: chosen, scopes, display_name_in_class: nameInClass.trim() });
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (key: keyof Scopes) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setScopes((s) => ({ ...s, [key]: event.target.checked }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('connect.title')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={busy} disabled={!chosen}>
            {t('connect.confirm')}
          </Button>
        </>
      }
    >
      {preview && (
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <dl className="rounded-adult bg-mist p-3 text-sm">
            <div className="flex gap-2">
              <dt className="text-ink-soft">{t('connect.classroom')}:</dt>
              <dd className="font-semibold">{preview.classroom.name}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-ink-soft">{t('connect.teacher')}:</dt>
              <dd className="font-semibold">{preview.teacher_name}</dd>
            </div>
            {preview.school_name && (
              <div className="flex gap-2">
                <dt className="text-ink-soft">{t('connect.school')}:</dt>
                <dd className="font-semibold">{preview.school_name}</dd>
              </div>
            )}
          </dl>
          {active.length === 0 ? (
            <Alert tone="warning">{t('connect.noChild')}</Alert>
          ) : (
            <SelectField
              label={t('connect.child')}
              value={chosen}
              onChange={(e) => setChildId(e.target.value)}
              options={active.map((c) => ({ value: c.id, label: c.display_name }))}
            />
          )}
          <TextField
            label={t('connect.nameInClass')}
            hint={t('connect.nameInClassHint')}
            maxLength={30}
            value={nameInClass}
            onChange={(e) => setNameInClass(e.target.value)}
          />
          <fieldset className="space-y-3">
            <legend className="mb-1 font-semibold">{t('connect.scopes')}</legend>
            <Switch
              label={t('scope.progress')}
              description={t('scope.progressHint')}
              checked={scopes.can_view_progress}
              onChange={toggle('can_view_progress')}
            />
            <Switch
              label={t('scope.details')}
              description={t('scope.detailsHint')}
              checked={scopes.can_view_details}
              onChange={toggle('can_view_details')}
            />
            <Switch
              label={t('scope.assign')}
              description={t('scope.assignHint')}
              checked={scopes.can_assign}
              onChange={toggle('can_assign')}
            />
          </fieldset>
          <p className="text-sm text-ink-soft">{t('connect.revokeNote')}</p>
        </div>
      )}
    </Modal>
  );
}
