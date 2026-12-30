<?php

namespace App\Enums;

enum AgentTool: string
{
    case ClaudeCode = 'claude_code';
    case Codex = 'codex';
    case Cursor = 'cursor';
    case Copilot = 'copilot';
    case Other = 'other';
}
