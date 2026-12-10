import React from 'react';

import { ccConfig as config } from '../../config/ccConfig';

const DataAccuracyPage = () => (
    <article>
        <section className="main-col">
            <h1 className="h2">Zasady dokładności i wykorzystywania danych</h1>
            <p>
                Dane udostępniane w serwisie Colouring {config.cityName} prezentowane są w stanie „takim, w jakim
                się znajdują” (<em>as is</em>), bez jakiejkolwiek gwarancji ich kompletności, aktualności ani
                przydatności do określonego celu. Zespół projektu oraz instytucje partnerskie nie ponoszą
                odpowiedzialności za decyzje podejmowane na podstawie udostępnianych danych.
            </p>
            <p>
                Zbiór łączy otwarte rejestry przestrzenne (w szczególności dane referencyjne o lokalizacji,
                użytkowaniu i planowaniu) z informacjami wprowadzanymi i weryfikowanymi w terenie przez
                uprawnionych użytkowników. Zachęcamy do korzystania z funkcji weryfikacji danych przy pracy
                badawczej i dydaktycznej.
            </p>
        </section>
    </article>
);

export default DataAccuracyPage;
