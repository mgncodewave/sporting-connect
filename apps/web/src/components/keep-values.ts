import { startTransition, type FormEvent } from 'react';

/**
 * Submit handler that runs a server action without React's automatic form reset,
 * so the user keeps what they typed (and the chosen file) when the server returns errors.
 */
export function keepValues(action: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(data));
  };
}
