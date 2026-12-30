<?php

namespace App\Enums;

enum AssistantProviderName: string
{
    case Anthropic = 'anthropic';
    case Openai = 'openai';
    case Compatible = 'compatible';
}
