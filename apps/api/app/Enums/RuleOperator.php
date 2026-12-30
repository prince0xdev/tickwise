<?php

namespace App\Enums;

enum RuleOperator: string
{
    case Equals = 'equals';
    case Contains = 'contains';
    case StartsWith = 'starts_with';
    case Regex = 'regex';
}
