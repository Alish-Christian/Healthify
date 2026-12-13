'use client';

import Link from 'next/link';
import { useProfile } from '@/components/profile-context';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

export function ProfileBanner() {
  const { profile, loading } = useProfile();
  if (loading || profile?.profileCompleted === true) return null;

  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground shadow-sm">
        Get <strong className="font-extrabold text-primary">5 free food scans</strong>. Set up your health profile to keep scanning.
      </p>
      <Link href="/profile">
        <Button size="lg" className="gap-2">
          Set up your profile for more scans
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </div>
  );
}
