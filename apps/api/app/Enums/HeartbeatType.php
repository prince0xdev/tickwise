<?php

namespace App\Enums;

enum HeartbeatType: string
{
    case File = 'file';
    case App = 'app';
    case Domain = 'domain';
}
