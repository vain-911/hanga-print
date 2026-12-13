"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileResult } from "./actions";

export function ProfileForm({ name }: { name: string }) {
  const [state, submit, pending] = useActionState(saveProfile, null as ProfileResult);
  return (
    <form action={submit} className="space-y-3">
      <div>
        <label className="label" htmlFor="profile-name">Full name</label>
        <input id="profile-name" name="name" className="input" autoComplete="name" defaultValue={name} minLength={2} maxLength={80} required />
      </div>
      {state && "error" in state && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      {state && "saved" in state && <p className="text-sm text-success" role="status">Profile saved.</p>}
      <button type="submit" className="btn-ghost" disabled={pending}>
        {pending ? "Saving…" : "Save name"}
      </button>
    </form>
  );
}
