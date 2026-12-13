"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";

const welcomeKey = "hangaprint-welcome-seen";

function completeWelcome() {
  try {
    window.localStorage.setItem(welcomeKey, "1");
  } catch {
    // The welcome can still be dismissed when browser storage is blocked.
  }
}

export function FirstVisitWelcome() {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (window.location.hash || !dialog.current) return;
    try {
      if (window.localStorage.getItem(welcomeKey)) return;
    } catch {
      // Storage is optional for using the shop.
    }
    if (!dialog.current.open) dialog.current.showModal();
    title.current?.focus();
  }, []);

  function closeWelcome() {
    completeWelcome();
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      onCancel={completeWelcome}
      aria-labelledby="welcome-title"
      aria-describedby="welcome-description"
      className="first-visit-dialog m-auto h-dvh max-h-none w-full max-w-none bg-surface text-ink backdrop:bg-deep/65 md:h-fit md:max-h-[calc(100dvh_-_3rem)] md:w-[calc(100%_-_3rem)] md:max-w-[920px] md:rounded-2xl"
    >
      <div className="grid min-h-full grid-rows-[auto_1fr] md:min-h-[510px] md:grid-cols-[0.9fr_1fr] md:grid-rows-1">
        <div className="flex min-w-0 flex-col gap-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 md:p-9 lg:p-11">
          <div className="my-auto">
            <h1 ref={title} tabIndex={-1} id="welcome-title" className="text-balance text-4xl font-bold leading-[1.04] tracking-tight focus-visible:[outline-style:none] sm:text-5xl">Welcome to HangaPrint</h1>
            <p id="welcome-description" className="mt-3 max-w-[36ch] text-pretty text-slate">
              Put your design on a T-shirt or mug, printed in Kigali. Create an account to save your profile and sign in with a password next time.
            </p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <Link href="/account?setup=1" onClick={closeWelcome} className="btn-primary">Sign up</Link>
              <Link href="/account" onClick={closeWelcome} className="btn-ghost">Sign in</Link>
            </div>
          </div>
          <button type="button" onClick={closeWelcome} className="btn self-end px-3 text-primary hover:bg-primary-container">
            Skip <Icon name="chevron_right" size={16} />
          </button>
        </div>
        <div className="relative -order-1 h-[clamp(135px,31dvh,310px)] bg-neutral-container md:h-auto">
          <Image src="/img/hero.webp" alt="A custom printed T-shirt and mug" fill sizes="(max-width: 767px) 100vw, 440px" className="object-cover object-[center_55%]" />
        </div>
      </div>
    </dialog>
  );
}
