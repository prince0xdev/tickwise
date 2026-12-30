<?php

namespace App\Enums;

enum DurationSource: string
{
    case Human = 'human';
    case Agent = 'agent';
    case External = 'external';
}
