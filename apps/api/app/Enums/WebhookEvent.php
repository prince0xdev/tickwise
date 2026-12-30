<?php

namespace App\Enums;

enum WebhookEvent: string
{
    case GoalMet = 'goal.met';
    case AiBudgetThresholdReached = 'ai_budget.threshold_reached';
    case ReportReady = 'report.ready';
    case ExportReady = 'export.ready';
    case ImportCompleted = 'import.completed';
    case TeamMemberJoined = 'team.member_joined';
    case AiSessionEnded = 'ai_session.ended';
}
