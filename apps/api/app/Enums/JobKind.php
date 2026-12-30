<?php

namespace App\Enums;

enum JobKind: string
{
    case Import = 'import';
    case Export = 'export';
    case RulesApply = 'rules_apply';
    case Recompute = 'recompute';
}
