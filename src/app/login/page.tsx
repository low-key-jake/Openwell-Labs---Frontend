import { redirect } from 'next/navigation';

// Sign-in was removed: anyone opening the old login URL goes straight to the workspace.
export default function LoginPage() {
  redirect('/ide');
}
