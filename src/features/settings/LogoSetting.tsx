import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { MediaPickerModal } from '@/features/presentations/components/MediaPickerModal';
import { useLiveStore } from '@/stores/presentation-store';

export interface LogoSettingProps {
  /** Media file name of the chosen logo. */
  fileName: string | null;
  onChange: (fileName: string | null) => void;
}

/** The picture that the Logo button puts in the bottom corner of the projector. */
export function LogoSetting({ fileName, onChange }: LogoSettingProps) {
  const [picking, setPicking] = useState(false);
  // Null also when the chosen picture was deleted from Media.
  const logoUrl = useLiveStore((state) => state.live.logoUrl);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-surface-900 px-3 py-2 text-xs">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt="Chosen logo"
          className="h-10 w-16 rounded bg-black object-contain"
        />
      ) : null}
      <div>
        <p className="font-medium text-content">Church logo</p>
        <p className="text-content-muted">
          {logoUrl ? 'The Logo button shows this picture.' : 'No logo chosen yet.'}
        </p>
      </div>
      <div className="ml-auto flex gap-1.5">
        <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
          {fileName ? 'Change logo' : 'Choose logo'}
        </Button>
        {fileName ? (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
            Remove logo
          </Button>
        ) : null}
      </div>
      <MediaPickerModal
        open={picking}
        type="image"
        title="Choose the church logo"
        onClose={() => setPicking(false)}
        onSelect={(asset) => onChange(asset.fileName)}
      />
    </div>
  );
}
