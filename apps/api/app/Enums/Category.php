<?php

namespace App\Enums;

enum Category: string
{
    case Coding = 'coding';
    case AiCoding = 'ai_coding';
    case Debugging = 'debugging';
    case Building = 'building';
    case RunningTests = 'running_tests';
    case WritingTests = 'writing_tests';
    case CodeReviewing = 'code_reviewing';
    case WritingDocs = 'writing_docs';
    case Browsing = 'browsing';
    case Meeting = 'meeting';
    case Other = 'other';
}
