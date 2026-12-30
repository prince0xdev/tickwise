<?php

namespace App\Enums;

enum ApiScope: string
{
    case HeartbeatsWrite = 'heartbeats:write';
    case HeartbeatsRead = 'heartbeats:read';
    case StatsRead = 'stats:read';
    case ProjectsRead = 'projects:read';
    case ProjectsWrite = 'projects:write';
    case AiRead = 'ai:read';
    case AiWrite = 'ai:write';
    case GoalsRead = 'goals:read';
    case GoalsWrite = 'goals:write';
    case RulesWrite = 'rules:write';
    case SharingWrite = 'sharing:write';
    case TeamsRead = 'teams:read';
    case TeamsWrite = 'teams:write';
    case InvoicesRead = 'invoices:read';
    case InvoicesWrite = 'invoices:write';
    case IntegrationsWrite = 'integrations:write';
    case ExportsWrite = 'exports:write';
    case WebhooksWrite = 'webhooks:write';
    case AccountRead = 'account:read';
    case AccountWrite = 'account:write';
}
