import SettingsFooter from './SettingsFooter';
import { useRef, useState } from 'react';
import { useAccount } from '../data/account';
import { studioRequest } from '../data/api';
import { resize } from '../data/profilePhoto';
import { Avatar } from '../components/ProfileMenu';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { Dialog, Field } from '../components/ui';
import { Input, Textarea } from '../components/controls/Fields';
import { usePendingSettings } from './usePendingSettings';

const fullName = (first: string, last: string) =>
  [first.trim(), last.trim()].filter(Boolean).join(' ').slice(0, 100);
const invalidName = /[@\p{Cc}\p{Cf}]/u;

function Detail({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'col-span-full' : undefined}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm font-medium [overflow-wrap:anywhere]">
        {value.trim() || (
          <span className="font-normal text-muted">Not provided</span>
        )}
      </dd>
    </div>
  );
}

export default function PersonalProfile() {
  const [editing, setEditing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { session, profileSaved, notify } = useAccount();
  const { profile } = session;
  const original = {
    firstName: profile?.firstName ?? '',
    lastName: profile?.lastName ?? '',
    name: session.name?.includes('@') ? '' : (session.name ?? ''),
    mobile: profile?.mobile ?? '',
    designation: profile?.designation ?? '',
    about: profile?.about ?? '',
    photo: session.photo ?? '',
  };
  const [draft, setDraft] = useState<typeof original>();
  const [custom, setCustom] = useState<boolean>();
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const values = draft ?? original;
  const { firstName, lastName, name, mobile, designation, about, photo } =
    values;
  const photoChanged = photo !== original.photo;
  const dirty = (Object.keys(original) as (keyof typeof original)[]).some(
    (key) => values[key] !== original[key],
  );
  const role = session.role.replaceAll('-', ' ');
  const phone = mobile.replace(/[ ()-]/g, '');
  const badPhone = !!mobile.trim() && !/^\+[1-9]\d{7,14}$/.test(phone);
  const badTitle = /[\p{Cc}\p{Cf}]/u.test(designation);
  const valid =
    !!firstName.trim() &&
    !!name.trim() &&
    ![firstName, lastName, name].some((v) => invalidName.test(v)) &&
    !badPhone &&
    !badTitle;
  const formRef = useRef<HTMLFormElement>(null);
  const state = usePendingSettings({
    formRef,
    dirty,
    valid,
    preparing,
    discard: reset,
    success: 'Profile updated successfully',
    async persist() {
      const response = await studioRequest<{ name: string }>('profile', {
        firstName,
        lastName,
        name,
        mobile: phone,
        designation,
        about,
        photo: photoChanged ? photo : undefined,
      });
      if (response?.name !== name.trim())
        throw Error('Save could not be confirmed. Please retry.');
      profileSaved({
        name: response.name,
        photo,
        profile: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          mobile: phone,
          designation: designation.trim(),
          about: about.trim(),
        },
      });
      reset();
    },
  });
  const busy = state.busy;
  function change(key: keyof typeof values, value: string) {
    const next = { ...values, [key]: value };
    const automatic = fullName(next.firstName, next.lastName);
    if (key === 'name') setCustom(value !== automatic);
    else if (
      (key === 'firstName' || key === 'lastName') &&
      !(custom ?? (!!name && name !== fullName(firstName, lastName)))
    )
      next.name = automatic;
    state.clear();
    setDraft(next);
    if (key === 'photo') {
      setPhotoError('');
      notify({
        kind: 'preview',
        text:
          value === original.photo
            ? 'Original photo restored.'
            : value
              ? 'Photo preview ready. Save to apply it.'
              : 'Photo removal pending. Save to confirm.',
      });
    }
  }
  function reset() {
    setEditing(false);
    setConfirmDiscard(false);
    setDraft(undefined);
    setCustom(undefined);
    setPhotoError('');
  }
  const nameError = (value: string, required = true) =>
    invalidName.test(value)
      ? 'Enter a name without an email address.'
      : draft && required && !value.trim()
        ? 'Required'
        : undefined;
  const summary = (
    <div className="profile-summary">
      <div className="profile-portrait">
        <Avatar photo={photo} name={name} />
      </div>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h3 className="text-xl font-semibold">
          {(editing ? name.trim() : fullName(firstName, lastName)) ||
            name.trim() ||
            fullName(firstName, lastName) ||
            'My account'}
        </h3>
        {designation.trim() && (
          <p className="text-sm text-muted">{designation}</p>
        )}
        <span className="mt-1 inline-flex items-center gap-1 text-sm capitalize text-accent">
          <WorkspaceIcon name="shield" className="size-4" />
          {role}
        </span>
      </div>
      {!editing ? (
        <button
          type="button"
          className="btn profile-edit"
          onClick={() => {
            state.clear();
            setEditing(true);
          }}
        >
          <WorkspaceIcon name="edit" className="size-4" /> Edit Profile
        </button>
      ) : (
        <div className="profile-photo-actions">
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn relative cursor-pointer focus-within:ring-2 focus-within:ring-focus">
              <WorkspaceIcon name="camera" className="size-4" />
              {photo ? 'Change photo' : 'Upload photo'}
              <input
                aria-label="Profile photo"
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={!!busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  state.clear();
                  setPhotoError('');
                  setPreparing(true);
                  try {
                    change('photo', await resize(file));
                  } catch {
                    const text =
                      'Photo not selected. Choose a valid JPEG, PNG or WebP up to 8 MB.';
                    setPhotoError(text);
                    notify({ kind: 'error', text });
                  } finally {
                    setPreparing(false);
                  }
                }}
              />
            </label>
            {photo && (
              <button
                type="button"
                disabled={!!busy}
                className="btn text-danger"
                onClick={() => change('photo', '')}
              >
                Remove photo
              </button>
            )}
          </div>
          {photoChanged ? (
            <div className="text-warning flex flex-wrap items-center gap-2 text-xs">
              {photo ? 'Preview · not saved' : 'Removal pending'}
              <button
                type="button"
                className="underline"
                disabled={busy}
                onClick={() => change('photo', original.photo)}
              >
                Undo
              </button>
            </div>
          ) : (
            <span className="text-xs text-muted">
              JPEG, PNG or WebP · up to 8 MB
            </span>
          )}
          {photoError && (
            <p className="max-w-60 text-xs text-danger">{photoError}</p>
          )}
        </div>
      )}
    </div>
  );
  if (!editing)
    return (
      <article className="personal-profile profile-view">
        {summary}
        <section className="profile-fields">
          <h3>
            <WorkspaceIcon name="member" />
            Personal information
          </h3>
          <dl className="profile-grid">
            <Detail label="First name" value={firstName} />
            <Detail label="Last name" value={lastName} />
            <Detail label="Display name" value={name} />
            <Detail label="Mobile number" value={mobile} />
            <Detail label="Registered email" value={session.email} wide />
          </dl>
        </section>
        <section className="profile-fields">
          <h3>
            <WorkspaceIcon name="studio" />
            Professional information
          </h3>
          <dl className="profile-grid">
            <Detail label="Designation" value={designation} />
            <Detail
              label="Account role"
              value={role.charAt(0).toUpperCase() + role.slice(1)}
            />
            <Detail label="About me" value={about} wide />
          </dl>
        </section>
      </article>
    );
  return (
    <form
      className="personal-profile"
      aria-busy={!!busy}
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        void state.save();
      }}
    >
      {summary}
      <fieldset disabled={!!busy} className="profile-fields">
        <legend>
          <WorkspaceIcon name="member" />
          Personal information
        </legend>
        <div className="profile-grid">
          <Field label="First name" error={nameError(firstName)}>
            <Input
              autoComplete="given-name"
              required
              maxLength={100}
              value={firstName}
              onChange={(e) => change('firstName', e.target.value)}
            />
          </Field>
          <Field label="Last name" error={nameError(lastName, false)}>
            <Input
              autoComplete="family-name"
              maxLength={100}
              value={lastName}
              onChange={(e) => change('lastName', e.target.value)}
            />
          </Field>
          <Field label="Display name" error={nameError(name)}>
            <Input
              autoComplete="nickname"
              required
              maxLength={100}
              value={name}
              onChange={(e) => change('name', e.target.value)}
            />
          </Field>
          <Field
            label="Mobile number"
            error={
              badPhone
                ? 'Include + and the country code, with 8–15 digits in total.'
                : undefined
            }
          >
            <Input
              autoComplete="tel"
              type="tel"
              placeholder="+ Country code and number"
              maxLength={32}
              value={mobile}
              onChange={(e) => change('mobile', e.target.value)}
            />
          </Field>
          <div className="col-span-full">
            <Field label="Registered email">
              <Input readOnly value={session.email} />
            </Field>
          </div>
        </div>
      </fieldset>
      <fieldset disabled={!!busy} className="profile-fields">
        <legend>
          <WorkspaceIcon name="studio" />
          Professional information
        </legend>
        <div className="profile-grid">
          <Field
            label="Designation"
            error={badTitle ? 'Enter a valid designation.' : undefined}
          >
            <Input
              autoComplete="organization-title"
              maxLength={100}
              value={designation}
              onChange={(e) => change('designation', e.target.value)}
            />
          </Field>
          <Field label="Account role">
            <Input className="capitalize" readOnly value={role} />
          </Field>
          <div className="relative col-span-full">
            <Field label="About me">
              <Textarea
                maxLength={300}
                rows={3}
                value={about}
                onChange={(e) => change('about', e.target.value)}
              />
            </Field>
            <span className="absolute right-0 top-0 text-xs text-muted">
              {about.length} / 300
            </span>
          </div>
        </div>
      </fieldset>
      <SettingsFooter
        state={state}
        onCancel={() => (dirty ? setConfirmDiscard(true) : state.reset())}
      />
      {confirmDiscard && (
        <Dialog
          title="Discard profile changes?"
          onClose={() => setConfirmDiscard(false)}
        >
          <p className="text-sm text-muted">
            Your saved profile and photo will stay unchanged.
          </p>
          <div className="actions mt-5 justify-end">
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="btn text-danger"
              onClick={state.reset}
            >
              Discard
            </button>
          </div>
        </Dialog>
      )}
    </form>
  );
}
