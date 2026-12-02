import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#08080A] text-white flex flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-xs text-zinc-500">404</p>
      <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-white">
        Page not found
      </h1>
      <p className="mt-1.5 text-sm text-zinc-400">
        The workspace route you requested does not exist.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-md bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200 transition"
      >
        Return to Workspace
      </Link>
    </div>
  );
}
