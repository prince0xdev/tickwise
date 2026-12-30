<?php

namespace App\Enums;

enum EmbedKind: string
{
    case Badge = 'badge';
    case Languages = 'languages';
    case Activity = 'activity';
    case Projects = 'projects';
}
