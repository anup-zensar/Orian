import { ReturnFocusDialog } from '../../components/ReturnFocusDialog';
import { useState } from 'react';
import {
  Button,
  Caption1,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  Select,
  Textarea,
  Toast,
  ToastBody,
  ToastTitle,
  useToastController,
} from '@fluentui/react-components';
import { FormFull, FormGrid } from '../../components/layout/FormGrid';
import { TOASTER_ID, useApiErrorToast } from '../../hooks/useApiErrorToast';
import { useOptions } from '../reference/options';
import { useAddEvidence, type Item } from './api';
import { ItemSelect } from './common';

/** "Add evidence": file upload (multipart) or pasted link, link URL, or email sign-off text (spec 8.7 d).
 * The Orion agent checks it as soon as it is added; the result shows in the Review column. */
export function AddEvidenceDialog(props: {
  transitionId: string;
  open: boolean;
  onClose: () => void;
  items: Item[] | undefined;
  initialItem?: string;
  initialTitle?: string;
  title?: string;
}) {
  const add = useAddEvidence(props.transitionId);
  const showError = useApiErrorToast();
  const { dispatchToast } = useToastController(TOASTER_ID);
  const [title, setTitle] = useState(props.initialTitle ?? '');
  // Types a person can add; system types are created by the system only.
  const types = useOptions('evidence_types').filter((o) => !o.meta.system);
  const [chosen, setType] = useState('');
  const type = chosen || types[0]?.value || '';
  // What the type needs: a file, a link URL or pasted text (list setting 'needs').
  const needs = types.find((o) => o.value === type)?.meta.needs;
  const [itemId, setItemId] = useState(props.initialItem ?? '');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  // Types that need a file can also take a pasted link (SharePoint): the person picks which.
  const [how, setHow] = useState<'file' | 'link'>('file');

  const isEmail = needs === 'text';
  const isLink = needs === 'url' || (needs === 'file' && how === 'link');
  const valid =
    title.trim().length > 0 &&
    (isLink ? url.trim().length > 0 : isEmail ? text.trim().length > 0 : file !== null);

  const submit = () => {
    const fd = new FormData();
    fd.set('title', title.trim());
    fd.set('type', type);
    if (itemId) fd.set('item_id', itemId);
    if (isLink) fd.set('url', url.trim());
    else if (isEmail) fd.set('text', text.trim());
    else if (file) fd.set('file', file);
    add.mutate(fd, {
      onSuccess: (ev) => {
        const rejected = ev.status === 'Rejected';
        dispatchToast(
          <Toast>
            <ToastTitle>
              {rejected
                ? `Orion rejected the evidence: ${ev.review_note ?? 'it did not match the item'}`
                : `Orion validated ${ev.title}`}
            </ToastTitle>
            {!rejected && itemId && (
              <ToastBody>
                {props.items?.find((i) => i.item_id === itemId)?.lens === 'Compliance'
                  ? `Next: set Design effectiveness, then set ${itemId} to Compliant (Assessment tab).`
                  : `Next: set ${itemId} to Completed (Assessment or Gates tab).`}
              </ToastBody>
            )}
          </Toast>,
          { intent: rejected ? 'warning' : 'success', timeout: 6000 },
        );
        setTitle('');
        setUrl('');
        setText('');
        setFile(null);
        props.onClose();
      },
      onError: showError,
    });
  };

  return (
    <ReturnFocusDialog open={props.open} onOpenChange={(_, d) => !d.open && props.onClose()}>
      <DialogSurface style={{ maxWidth: 640, width: '95vw' }}>
        <DialogBody>
          <DialogTitle>{props.title ?? 'Add evidence'}</DialogTitle>
          <DialogContent>
            <FormGrid minColWidth={220}>
              <FormFull>
                <Field label="Title" required>
                  <Input value={title} onChange={(_, d) => setTitle(d.value)} />
                </Field>
              </FormFull>
              <Field label="Type" required>
                <Select value={type} onChange={(_, d) => setType(d.value)}>
                  {types.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <FormFull>
                <ItemSelect
                  label="Checklist item"
                  items={props.items?.filter(
                    (i) => i.applicability !== 'Not applicable' || i.item_id === itemId,
                  )}
                  value={itemId}
                  onChange={setItemId}
                  emptyLabel="General evidence (no item)"
                />
                {!itemId && (
                  <Caption1>
                    Not linked to a checklist item - the item will still show 'Needs evidence'. Pick
                    the item if this evidence is for one.
                  </Caption1>
                )}
              </FormFull>
              {needs === 'file' && (
                <Field label="Add as">
                  <Select value={how} onChange={(_, d) => setHow(d.value as 'file' | 'link')}>
                    <option value="file">Upload a file</option>
                    <option value="link">Paste a link</option>
                  </Select>
                </Field>
              )}
              {isLink && (
                <FormFull>
                  <Field
                    label="Link URL"
                    required
                    hint="Orion checks the title and address only; it cannot open the link. Make sure the title or address names the document (for example PIRA or SAD)."
                  >
                    <Input
                      value={url}
                      onChange={(_, d) => setUrl(d.value)}
                      placeholder="https://"
                    />
                  </Field>
                </FormFull>
              )}
              {isEmail && (
                <FormFull>
                  <Field label="Sign-off text" required hint="Paste the email sign-off wording.">
                    <Textarea value={text} onChange={(_, d) => setText(d.value)} rows={4} />
                  </Field>
                </FormFull>
              )}
              {!isLink && !isEmail && (
                <FormFull>
                  <Field label="File" required>
                    <input
                      type="file"
                      aria-label="File"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </Field>
                </FormFull>
              )}
            </FormGrid>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={props.onClose}>
              Cancel
            </Button>
            <Button appearance="primary" disabled={!valid || add.isPending} onClick={submit}>
              {add.isPending ? 'Adding…' : (props.title ?? 'Add evidence')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </ReturnFocusDialog>
  );
}
