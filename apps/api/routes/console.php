<?php

use App\Models\AccessToken;
use App\Models\DeviceAuthorization;
use App\Models\EmailVerification;
use App\Models\PasswordReset;
use Illuminate\Support\Facades\Schedule;

Schedule::command('model:prune', ['--model' => [AccessToken::class, DeviceAuthorization::class, EmailVerification::class, PasswordReset::class]])->daily();
