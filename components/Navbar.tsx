'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Upload,
  FileSpreadsheet,
  MessageSquare,
  FolderKanban,
  Database,
  Zap,
  Menu,
  X,
} from 'lucide-react';

const links = [
  { href: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/upload', label: 'Upload', Icon: Upload },
  { href: '/autofill', label: 'Auto-Fill BOQ', Icon: FileSpreadsheet },
  { href: '/chat', label: 'AI Chat', Icon: MessageSquare },
  { href: '/projects', label: 'Projects', Icon: FolderKanban },
  { href: '/rates', label: 'Rate Database', Icon: Database },
];

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <nav className="border-b border-gray-200 bg-white sticky top-0 z-30">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-3 py-3 sm:px-4">
        <Link href="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
          <Zap className="h-5 w-5 text-brand-600" strokeWidth={2.5} aria-hidden="true" />
          <span className="text-base sm:text-lg font-bold text-brand-700 tracking-tight">Quotation Dash</span>
        </Link>
        <button
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-gray-700 hover:bg-gray-100"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <ul className="hidden md:flex items-center gap-1">
          {links.map(({ href, label, Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname?.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                    active ? 'bg-brand-50 text-brand-700' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      {open && (
        <ul className="md:hidden border-t border-gray-200 bg-white px-2 py-2">
          {links.map(({ href, label, Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname?.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium ${
                    active ? 'bg-brand-50 text-brand-700' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}
