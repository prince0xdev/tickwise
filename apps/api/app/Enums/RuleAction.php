<?php

namespace App\Enums;

enum RuleAction: string
{
    case Set = 'set';
    case Exclude = 'exclude';
}
