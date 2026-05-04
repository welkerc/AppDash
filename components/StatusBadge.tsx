const STATUS_STYLES: Record<string, string> = {
  applied: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  phone_screen: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300',
  interview: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
  offer: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  rejected: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  withdrawn: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400',
};

const STATUS_LABELS: Record<string, string> = {
  applied: 'Applied',
  phone_screen: 'Phone Screen',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export default function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
