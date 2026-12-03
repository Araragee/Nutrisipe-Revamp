import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useRecipeModeration, type ReportReason, type ReportTarget } from '../../api/recipeSocial';
import { toast } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';
import { sheetGone } from '../Pickers';
import { Chip, PrimaryButton, Sheet, Txt } from '../ui';

export type ModerationTarget = { report: ReportTarget; userId: string; name: string };

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Inappropriate content' },
  { value: 'MISINFORMATION', label: 'Misinformation' },
  { value: 'COPYRIGHT', label: 'Copyright' },
  { value: 'OTHER', label: 'Other' },
];

export function RecipeActions({ target, onClose, onBlocked }: {
  target: ModerationTarget | null;
  onClose: () => void;
  onBlocked: (userId: string) => void;
}) {
  const t = useTheme();
  const { report, block } = useRecipeModeration();
  const [step, setStep] = useState<'actions' | 'report' | 'block'>('actions');
  const [reason, setReason] = useState<ReportReason>();
  const pending = report.isPending || block.isPending;
  const item = target?.report.type === 'COMMENT' ? 'comment' : 'recipe';
  const title = {
    actions: item === 'recipe' ? 'Recipe options' : 'Comment options',
    report: `Report ${item}`,
    block: `Block ${target?.name ?? 'user'}?`,
  }[step];
  const error = report.error ?? block.error;

  const close = () => {
    onClose();
    setStep('actions');
    setReason(undefined);
    report.reset();
    block.reset();
  };

  const sendReport = async () => {
    if (!target || !reason) return;
    try {
      await report.mutateAsync({ ...target.report, reason });
    } catch {
      return;
    }
    close();
    await sheetGone();
    toast('Report submitted');
  };

  const blockUser = async () => {
    if (!target) return;
    try {
      await block.mutateAsync(target.userId);
    } catch {
      return;
    }
    close();
    await sheetGone();
    toast('User blocked');
    onBlocked(target.userId);
  };

  return (
    <Sheet open={!!target} onClose={() => { if (!pending) close(); }} title={title}>
      <View style={{ paddingHorizontal: 22, gap: 12 }}>
        {step === 'actions' && (
          <>
            <Pressable accessibilityRole="button" onPress={() => setStep('report')} style={{ paddingVertical: 12 }}>
              <Txt f="i6" size={15}>Report {item}</Txt>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setStep('block')} style={{ paddingVertical: 12 }}>
              <Txt f="i6" size={15} color={palette.danger}>{item === 'recipe' ? 'Block author' : 'Block user'}</Txt>
            </Pressable>
          </>
        )}
        {step === 'report' && (
          <>
            <Txt color={t.text2}>Why are you reporting this {item}?</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {REASONS.map((option) => (
                <Chip key={option.value} label={option.label} active={reason === option.value} onPress={() => { if (!pending) setReason(option.value); }} />
              ))}
            </View>
            <PrimaryButton label={pending ? 'Sending…' : 'Send report'} onPress={sendReport} disabled={pending || !reason} />
          </>
        )}
        {step === 'block' && (
          <>
            <Txt color={t.text2}>Their recipes and comments will be hidden from you.</Txt>
            <PrimaryButton label={pending ? 'Blocking…' : 'Block user'} onPress={blockUser} disabled={pending} />
          </>
        )}
        {error && <Txt color={palette.danger}>{errorMessage(error)}</Txt>}
        <Pressable accessibilityRole="button" onPress={close} disabled={pending} style={{ alignSelf: 'center', padding: 10 }}>
          <Txt f="i6" color={t.text2}>Cancel</Txt>
        </Pressable>
      </View>
    </Sheet>
  );
}
