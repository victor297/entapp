"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useChangeMyPasswordMutation, useDeleteMyAccountMutation, useGetMeQuery, useUpdateMyProfileMutation } from "@/redux/services/authApi";
import { clearBookmarkState } from "@/lib/bookmark-state";
import { ApiError, buttonClass, fieldClass, Message, Workspace } from "./Workspace";
import { PageSkeleton } from "./LoadingSkeleton";
import CountryStateFields from "@/components/ui/CountryStateFields";

type ProfileForm = {
  firstName: string;
  lastName: string;
  streetAddress: string;
  streetAddress2: string;
  city: string;
  state: string;
  country: string;
};

const emptyProfile: ProfileForm = {
  firstName: "",
  lastName: "",
  streetAddress: "",
  streetAddress2: "",
  city: "",
  state: "",
  country: "",
};

export default function CustomerProfile() {
  const router = useRouter();
  const profile = useGetMeQuery();
  const [updateProfile, updateState] = useUpdateMyProfileMutation();
  const [changePassword, passwordState] = useChangeMyPasswordMutation();
  const [deleteAccount, deleteState] = useDeleteMyAccountMutation();
  const [values, setValues] = useState<ProfileForm>(emptyProfile);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState<unknown>();
  const [passwordValues, setPasswordValues] = useState({ oldPassword: "", password: "", confirmPassword: "" });
  const [passwordNotice, setPasswordNotice] = useState("");
  const [passwordError, setPasswordError] = useState<unknown>();
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState<unknown>();

  useEffect(() => {
    if (!profile.data) return;
    setValues({
      firstName: profile.data.firstName ?? "",
      lastName: profile.data.lastName ?? "",
      streetAddress: profile.data.streetAddress ?? "",
      streetAddress2: profile.data.streetAddress2 ?? "",
      city: profile.data.city ?? "",
      state: profile.data.state ?? "",
      country: profile.data.country ?? "",
    });
  }, [profile.data]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setSaveError(undefined);
    try {
      await updateProfile({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        streetAddress: values.streetAddress.trim(),
        streetAddress2: values.streetAddress2.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        country: values.country.trim(),
      }).unwrap();
      setNotice("Your profile has been updated.");
    } catch (error) {
      setSaveError(error);
    }
  }

  function setField(field: keyof ProfileForm, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordNotice("");
    setPasswordError(undefined);
    if (passwordValues.password !== passwordValues.confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    try {
      const result = await changePassword({ oldPassword: passwordValues.oldPassword, password: passwordValues.password }).unwrap();
      setPasswordNotice(result.message || "Your password has been changed.");
      setPasswordValues({ oldPassword: "", password: "", confirmPassword: "" });
    } catch (error) {
      setPasswordError(error);
    }
  }

  async function removeAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(undefined);
    if (deleteConfirmation !== "DELETE") {
      setDeleteError("Type DELETE to confirm account deletion.");
      return;
    }
    try {
      await deleteAccount().unwrap();
      const userId = profile.data?.id;
      clearBookmarkState(userId ?? null);
      if (userId) localStorage.removeItem(`current-user:${userId}`);
      for (const storage of [localStorage, sessionStorage]) {
        for (const key of ["access_token", "refresh_token", "token_expiry", "user_id"]) storage.removeItem(key);
      }
      window.dispatchEvent(new Event("auth-change"));
      router.replace("/");
    } catch (error) {
      setDeleteError(error);
    }
  }

  return (
    <Workspace role="customer" title="My profile">
      {profile.isLoading && <PageSkeleton />}
      {profile.error && <ApiError error={profile.error} retry={profile.refetch} />}
      {profile.data && (
        <div className="max-w-4xl space-y-6">
        <form onSubmit={save} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div>
            <h2 className="text-xl font-semibold">Personal details</h2>
            <p className="mt-1 text-sm text-gray-600">Your email address is used for account access and cannot be changed here.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">First name
              <input required minLength={2} maxLength={50} className={fieldClass} value={values.firstName} onChange={(event) => setField("firstName", event.target.value)} />
            </label>
            <label className="block text-sm font-medium">Last name
              <input required minLength={2} maxLength={50} className={fieldClass} value={values.lastName} onChange={(event) => setField("lastName", event.target.value)} />
            </label>
            <label className="block text-sm font-medium sm:col-span-2">Email address
              <input disabled className={`${fieldClass} bg-gray-100`} value={profile.data.email} />
            </label>
            <label className="block text-sm font-medium sm:col-span-2">Street address
              <input maxLength={255} className={fieldClass} value={values.streetAddress} onChange={(event) => setField("streetAddress", event.target.value)} />
            </label>
            <label className="block text-sm font-medium sm:col-span-2">Apartment, suite, etc. (optional)
              <input maxLength={255} className={fieldClass} value={values.streetAddress2} onChange={(event) => setField("streetAddress2", event.target.value)} />
            </label>
            <label className="block text-sm font-medium">City
              <input maxLength={60} className={fieldClass} value={values.city} onChange={(event) => setField("city", event.target.value)} />
            </label>
            <CountryStateFields
              country={values.country}
              state={values.state}
              onCountryChange={(value) => setField("country", value)}
              onStateChange={(value) => setField("state", value)}
              countryId="profile-country"
              stateId="profile-state"
            />
          </div>

          {Boolean(saveError) && <ApiError error={saveError} />}
          {notice && <Message>{notice}</Message>}
          <button className={buttonClass} disabled={updateState.isLoading}>
            {updateState.isLoading ? "Saving…" : "Save profile"}
          </button>
        </form>
        <form onSubmit={savePassword} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div>
            <h2 className="text-xl font-semibold">Change password</h2>
            <p className="mt-1 text-sm text-gray-600">Enter your current password and choose a new password with 10–15 characters, including uppercase, lowercase, a number, and a symbol.</p>
          </div>
          <label className="block text-sm font-medium">Current password
            <input required type="password" autoComplete="current-password" minLength={10} maxLength={15} className={fieldClass} value={passwordValues.oldPassword} onChange={(event) => setPasswordValues((current) => ({ ...current, oldPassword: event.target.value }))} />
          </label>
          <label className="block text-sm font-medium">New password
            <input required type="password" autoComplete="new-password" minLength={10} maxLength={15} className={fieldClass} value={passwordValues.password} onChange={(event) => setPasswordValues((current) => ({ ...current, password: event.target.value }))} />
          </label>
          <label className="block text-sm font-medium">Confirm new password
            <input required type="password" autoComplete="new-password" minLength={10} maxLength={15} className={fieldClass} value={passwordValues.confirmPassword} onChange={(event) => setPasswordValues((current) => ({ ...current, confirmPassword: event.target.value }))} />
          </label>
          {typeof passwordError === "string" ? <Message error>{passwordError}</Message> : Boolean(passwordError) && <ApiError error={passwordError} />}
          {passwordNotice && <Message>{passwordNotice}</Message>}
          <button className={buttonClass} disabled={passwordState.isLoading}>
            {passwordState.isLoading ? "Updating…" : "Change password"}
          </button>
        </form>
        <form onSubmit={removeAccount} className="space-y-4 rounded-2xl border border-red-200 bg-white p-5 shadow-sm sm:p-7">
          <div>
            <h2 className="text-xl font-semibold text-red-800">Delete account</h2>
            <p className="mt-1 text-sm text-gray-700">This deactivates your customer account and signs you out. Type DELETE to confirm. This action cannot be undone from your profile.</p>
          </div>
          <label className="block text-sm font-medium">Type DELETE to confirm
            <input required autoComplete="off" className={fieldClass} value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} />
          </label>
          {Boolean(deleteError) && <ApiError error={deleteError} />}
          <button className="inline-flex items-center justify-center rounded-lg bg-red-700 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={deleteState.isLoading || deleteConfirmation !== "DELETE"}>
            {deleteState.isLoading ? "Deleting…" : "Delete my account"}
          </button>
        </form>
        </div>
      )}
    </Workspace>
  );
}
