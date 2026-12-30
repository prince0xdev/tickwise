<?php

// The rules the API uses. English comes with Laravel.
return [
    'after' => 'Le champ :attribute doit être une date après :date.',
    'after_or_equal' => 'Le champ :attribute doit être une date égale ou postérieure à :date.',
    'before' => 'Le champ :attribute doit être une date avant :date.',
    'between' => [
        'numeric' => 'Le champ :attribute doit être entre :min et :max.',
    ],
    'boolean' => 'Le champ :attribute doit être vrai ou faux.',
    'date' => 'Le champ :attribute doit être une date.',
    'date_format' => 'Le champ :attribute doit suivre le format :format.',
    'distinct' => 'Le champ :attribute est en double.',
    'email' => 'Le champ :attribute doit être une adresse e-mail.',
    'enum' => 'La valeur de :attribute est inconnue.',
    'in' => 'La valeur de :attribute est inconnue.',
    'integer' => 'Le champ :attribute doit être un nombre entier.',
    'list' => 'Le champ :attribute doit être une liste.',
    'max' => [
        'array' => 'Le champ :attribute doit avoir au plus :max éléments.',
        'numeric' => 'Le champ :attribute doit valoir au plus :max.',
        'string' => 'Le champ :attribute doit avoir au plus :max caractères.',
    ],
    'min' => [
        'array' => 'Le champ :attribute doit avoir au moins :min éléments.',
        'numeric' => 'Le champ :attribute doit valoir au moins :min.',
        'string' => 'Le champ :attribute doit avoir au moins :min caractères.',
    ],
    'numeric' => 'Le champ :attribute doit être un nombre.',
    'regex' => 'Le format de :attribute est invalide.',
    'required' => 'Le champ :attribute est obligatoire.',
    'string' => 'Le champ :attribute doit être un texte.',
    'timezone' => 'Le champ :attribute doit être un fuseau horaire connu.',
    'unique' => 'La valeur de :attribute est déjà prise.',
    'uuid' => 'Le champ :attribute doit être un UUID.',

    'attributes' => [
        'email' => 'adresse e-mail',
        'name' => 'nom',
        'password' => 'mot de passe',
        'timezone' => 'fuseau horaire',
        'username' => 'nom d’utilisateur',
    ],
];
