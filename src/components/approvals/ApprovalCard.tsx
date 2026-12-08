import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Calendar,
  CheckCircle2,
  Flag,
  Info,
  MessageSquare,
  MoreHorizontal,
  Tag,
  XCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import type { PendingRequest } from '@/hooks/usePendingApprovals';

interface ApprovalCardProps {
  request: PendingRequest;
  onApprove: () => void;
  onReject: () => void;
  onRequestChanges: () => void;
  onViewDetails: () => void;
  isProcessing?: boolean;
}

const AVATAR_TONES = [
  'bg-[#E6F7EF] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-[#EEF0FF] text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/20 dark:text-amber-300',
  'bg-[#FCE7F3] text-[#BE185D] dark:bg-pink-500/20 dark:text-pink-300',
  'bg-[#E0F2FE] text-[#0369A1] dark:bg-sky-500/20 dark:text-sky-300',
];

function getAvatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RQ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const STATUS_TAG_CONFIG: Record<
  string,
  { label: string; className: string; icon: typeof Flag }
> = {
  submitted: {
    label: 'Submitted',
    className:
      'bg-[#EEF0FF] text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300',
    icon: Flag,
  },
  in_review: {
    label: 'In Review',
    className:
      'bg-[#E5F7EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300',
    icon: Flag,
  },
  change_requested: {
    label: 'Needs Info',
    className:
      'bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300',
    icon: Flag,
  },
  approved: {
    label: 'Approved',
    className:
      'bg-[#E5F7EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    className:
      'bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300',
    icon: XCircle,
  },
};

export function ApprovalCard({
  request,
  onApprove,
  onReject,
  onRequestChanges,
  onViewDetails,
  isProcessing = false,
}: ApprovalCardProps) {
  const typeName = request.request_type?.name || 'Request';
  const submitterName = request.submitter
    ? `${request.submitter.first_name || ''} ${request.submitter.last_name || ''}`.trim() ||
      request.submitter.email
    : 'Unknown Requester';

  const initials = getInitials(submitterName);
  const avatarTone = getAvatarTone(submitterName);

  const formattedCreated = format(new Date(request.created_at), 'd MMMM yyyy');
  const dateRange =
    request.start_date && request.end_date
      ? `${format(new Date(request.start_date), 'MMM d')} – ${format(new Date(request.end_date), 'MMM d')}`
      : null;

  const formTitle =
    request.form_data &&
    typeof request.form_data === 'object' &&
    !Array.isArray(request.form_data) &&
    typeof (request.form_data as Record<string, unknown>).title === 'string'
      ? String((request.form_data as Record<string, unknown>).title)
      : null;

  const headline =
    formTitle || `${typeName} — ${submitterName.split(' ')[0] || 'Team'}`;

  const statusConfig =
    STATUS_TAG_CONFIG[request.status] || STATUS_TAG_CONFIG.submitted;
  const StatusIcon = statusConfig.icon;
  const isActionable =
    request.status === 'submitted' ||
    request.status === 'in_review' ||
    request.status === 'change_requested';

  return (
    <article className="group rounded-[22px] bg-card p-5 border border-border/75 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] hover:border-border transition-all duration-200 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        {/* Top Row: Avatar + Requester Name + Status Tag */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${avatarTone}`}
              aria-hidden="true"
            >
              {initials}
            </div>
            <span className="text-sm font-semibold text-foreground truncate">
              {submitterName}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${statusConfig.className}`}
          >
            <StatusIcon className="h-3 w-3 shrink-0" />
            {statusConfig.label}
          </span>
        </div>

        {/* Structured Dual Metadata Tiles */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-muted/70 px-3 py-2.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Tag className="h-3 w-3 shrink-0" />
              <span>Type</span>
            </div>
            <p className="text-[13px] font-medium text-foreground truncate mt-0.5">
              {typeName}
            </p>
          </div>

          <div className="rounded-xl bg-muted/70 px-3 py-2.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Calendar className="h-3 w-3 shrink-0" />
              <span>{dateRange ? 'Dates' : 'Submitted'}</span>
            </div>
            <p className="text-[13px] font-medium text-foreground tabular-nums truncate mt-0.5">
              {dateRange || formattedCreated}
            </p>
          </div>
        </div>

        {/* Title & Summary */}
        <div className="space-y-1.5">
          <h3 className="text-[15px] font-semibold text-foreground leading-snug line-clamp-1">
            {headline}
          </h3>
          <p className="text-[13px] text-muted-foreground leading-relaxed line-clamp-2 min-h-[2.45rem]">
            {request.description || 'No description provided'}
          </p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-2 pt-1">
        <Button
          type="button"
          variant="secondary"
          onClick={onViewDetails}
          className="flex-1 h-10 rounded-full text-[13px] font-medium gap-1.5 whitespace-nowrap"
        >
          <Info className="h-3.5 w-3.5 shrink-0" />
          View details
        </Button>

        {isActionable && (
          <>
            <Button
              type="button"
              onClick={onApprove}
              disabled={isProcessing}
              className="flex-1 h-10 rounded-full bg-foreground text-background hover:bg-foreground/90 text-[13px] font-medium gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Approve
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  disabled={isProcessing}
                  aria-label="More approval actions"
                  className="h-10 w-10 rounded-full shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 rounded-xl">
                <DropdownMenuItem
                  onClick={onRequestChanges}
                  className="gap-2 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Request changes
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onReject}
                  className="gap-2 cursor-pointer text-destructive focus:text-destructive"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject request
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </article>
  );
}
