'use client';

import { Check, Copy } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { Button, IconButton } from './button';
import { toast } from './toast';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    toast.error('Could not copy. Your browser blocked clipboard access.');
    return false;
  }
}

export function CopyButton({ text, label, children }: { text: string; label: string; children?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async () => setCopied(await copyText(text));
  const Icon = copied ? Check : Copy;
  return children ? (
    <Button onClick={copy} icon={<Icon size={15} />}>
      {copied ? 'Copied' : children}
    </Button>
  ) : (
    <IconButton size="sm" label={copied ? 'Copied' : label} onClick={copy}>
      <Icon size={14} />
    </IconButton>
  );
}
