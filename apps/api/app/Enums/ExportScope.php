<?php

namespace App\Enums;

enum ExportScope: string
{
    case Heartbeats = 'heartbeats';
    case Daily = 'daily';
}
