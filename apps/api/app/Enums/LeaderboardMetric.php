<?php

namespace App\Enums;

enum LeaderboardMetric: string
{
    case HumanTime = 'human_time';
    case AgentTime = 'agent_time';
}
