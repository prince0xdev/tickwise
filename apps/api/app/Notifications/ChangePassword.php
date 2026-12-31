<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Encrypted in the queue: the token opens the account.
 */
class ChangePassword extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    /** An email server that is down for a moment must not lose the link. */
    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300, 900];

    public function __construct(public readonly string $token) {}

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(__('Change your password'))
            ->greeting(__('Hello!'))
            ->line(__('Someone asked to change the password of your Tickwise account.'))
            ->action(__('Choose a new password'), config('tickwise.site_url').'/password?token='.$this->token)
            ->line(__('This link works for 1 hour. If it was not you, ignore this message: nothing changes.'))
            ->salutation(__('The Tickwise server'));
    }
}
