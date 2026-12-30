<?php

namespace App\Enums;

enum EmbedRange: string
{
    case Last7Days = 'last_7_days';
    case Last30Days = 'last_30_days';
    case AllTime = 'all_time';
}
