<?php

namespace App\Enums;

enum IntegrationProvider: string
{
    case Github = 'github';
    case Gitlab = 'gitlab';
    case Slack = 'slack';
    case GoogleCalendar = 'google_calendar';
    case MicrosoftCalendar = 'microsoft_calendar';
}
