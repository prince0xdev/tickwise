<?php

namespace App\Enums;

enum IntegrationStatus: string
{
    case Connected = 'connected';
    case Expired = 'expired';
    case Error = 'error';
}
