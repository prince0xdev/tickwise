<?php

namespace App\Enums;

enum GoalMetric: string
{
    case HumanTime = 'human_time';
    case AgentTime = 'agent_time';
    case AiCost = 'ai_cost';
}
