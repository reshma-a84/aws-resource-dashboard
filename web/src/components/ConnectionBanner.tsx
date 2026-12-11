import type { AccountInfo } from '../../../shared/types';

export function ConnectionBanner({ account }: { account: AccountInfo }) {
  if (account.connected) {
    return (
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[var(--status-good)]" aria-hidden />
        Connected to account <span className="font-mono">{account.accountMasked}</span> as{' '}
        <span className="font-mono">{account.principal}</span> (profile <span className="font-mono">{account.profile}</span>)
      </p>
    );
  }
  return (
    <div role="alert" className="rounded-xl border border-[var(--status-critical)] bg-red-50 p-4 dark:bg-red-950/40">
      <p className="font-semibold">Could not sign in with profile "{account.profile}"</p>
      <p className="mt-1 font-mono text-sm">
        {account.error?.code}: {account.error?.message}
      </p>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Check the profile in a terminal with{' '}
        <code className="font-mono">aws sts get-caller-identity --profile {account.profile}</code>. For SSO profiles,
        run <code className="font-mono">aws sso login --profile {account.profile}</code> first.
      </p>
    </div>
  );
}
