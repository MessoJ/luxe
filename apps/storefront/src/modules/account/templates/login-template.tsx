"use client"

import { useState } from "react"

import Login from "@modules/account/components/login"
import Register from "@modules/account/components/register"
import BrandLogo from "@modules/common/components/brand-logo"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

const LoginTemplate = () => {
  const [currentView, setCurrentView] = useState<string>(LOGIN_VIEW.SIGN_IN)

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col items-center py-4 sm:py-8">
      <div className="w-full rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-4">
          <BrandLogo variant="horizontal" tone="dark" className="h-5 w-auto" />
          <div
            role="tablist"
            aria-label="Account access"
            className="grid w-full grid-cols-2 rounded-pill border border-line bg-canvas p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={currentView === LOGIN_VIEW.SIGN_IN}
              onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
              className={
                currentView === LOGIN_VIEW.SIGN_IN
                  ? "rounded-pill bg-ink py-2 text-[13px] font-medium text-surface shadow-sm transition-colors"
                  : "rounded-pill py-2 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
              }
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={currentView === LOGIN_VIEW.REGISTER}
              onClick={() => setCurrentView(LOGIN_VIEW.REGISTER)}
              className={
                currentView === LOGIN_VIEW.REGISTER
                  ? "rounded-pill bg-ink py-2 text-[13px] font-medium text-surface shadow-sm transition-colors"
                  : "rounded-pill py-2 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
              }
            >
              Create account
            </button>
          </div>
        </div>

        {currentView === LOGIN_VIEW.SIGN_IN ? (
          <Login setCurrentView={setCurrentView} />
        ) : (
          <Register setCurrentView={setCurrentView} />
        )}
      </div>
    </div>
  )
}

export default LoginTemplate
