<?php

return [

    'version' => '0.1.0',

    // The oldest editor extension this server still understands.
    'min_extension_version' => '0.1.0',

    // The website: the links sent by email and the approval of an editor open it.
    'site_url' => rtrim((string) env('SITE_URL', 'http://localhost:3000'), '/'),

    'public_instance' => (bool) env('PUBLIC_INSTANCE', false),

    'registration_open' => (bool) env('REGISTRATION_OPEN', true),

    // How long a person stays signed in on the website.
    'session_days' => (int) env('SESSION_DAYS', 30),

];
