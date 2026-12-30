<?php

namespace App\Enums;

enum RuleField: string
{
    case Entity = 'entity';
    case Project = 'project';
    case Branch = 'branch';
    case Language = 'language';
    case Category = 'category';
    case Editor = 'editor';
}
