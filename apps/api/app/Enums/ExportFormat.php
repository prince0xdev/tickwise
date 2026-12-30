<?php

namespace App\Enums;

enum ExportFormat: string
{
    case Json = 'json';
    case Csv = 'csv';
}
