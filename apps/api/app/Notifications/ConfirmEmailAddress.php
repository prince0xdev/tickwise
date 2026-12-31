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
class ConfirmEmailAddress extends Notification implements ShouldBeEncrypted, ShouldQueue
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
            ->subject(__('Confirm your email address'))
            ->greeting(__('Hello!'))
            ->line(__('Use this link to confirm the address of your Tickwise account.'))
            ->action(__('Confirm the address'), config('tickwise.site_url').'/verify-email?token='.$this->token)
            ->line(__('This link works for 3 days. If you did not create an account, ignore this message.'))
            ->salutation(__('The Tickwise server'));
    }
}
