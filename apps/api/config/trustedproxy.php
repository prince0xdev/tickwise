<?php

return [

    /*
    | The proxies whose X-Forwarded headers give the address of the person and https.
    | "*" trusts whoever connects: only when nothing but the proxy can reach the API, as on Heroku.
    */
    'proxies' => env('TRUSTED_PROXIES'),

];
