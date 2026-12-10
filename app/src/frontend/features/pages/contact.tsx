import React from 'react';
import { Link } from 'react-router-dom';

import { ccConfig } from '../../config/ccConfig';

const ContactPage = () => (
    <article>
        <section className="main-col">
            <h1 className="h2">Kontakt i informacje o projekcie</h1>
            <p>
                <strong>Colouring Poland</strong> to otwarta, niekomercyjna platforma badawcza i edukacyjna
                gromadząca dane przestrzenne o budynkach w Polsce. Projekt realizowany jest we współpracy
                środowiska akademickiego i instytucji partnerskich w ramach międzynarodowego konsorcjum{' '}
                <a href="https://colouringcities.org/">Colouring Cities Research Programme (CCRP)</a>.
            </p>

            <h2 className="h3">Kod źródłowy i zgłoszenia techniczne</h2>
            <p>
                Kod źródłowy platformy udostępniany jest na otwartej licencji GNU GPL-3.0 w repozytorium GitHub:{' '}
                <a href={ccConfig.githubURL}>{ccConfig.githubURL}</a>.
            </p>
            <p>
                Uwagi merytoryczne, propozycje rozwoju oraz błędy techniczne można zgłaszać w sekcji dyskusji:{' '}
                <a href={ccConfig.githubURL + '/discussions'}>{ccConfig.githubURL + '/discussions'}</a>.
            </p>

            <h2 className="h3">Atrybucja danych i map</h2>
            <p>
                Wykorzystując zrzuty mapy lub dane z platformy Colouring Poland w publikacjach, opracowaniach
                lub materiałach dydaktycznych, prosimy o podanie źródła:
            </p>
            <p>
                <code>
                    Colouring Poland – dane o atrybutach budynków: © Współtwórcy Colouring Poland (ODbL).
                    Podkład mapowy: © OpenStreetMap contributors.
                </code>
            </p>

            <h2 className="h3">Zgłaszanie incydentów bezpieczeństwa i sprawy prywatności</h2>
            <p>
                Podejrzenia incydentów bezpieczeństwa (np. nieuprawniony dostęp, phishing, nietypowe błędy)
                prosimy zgłaszać niezwłocznie przez system{' '}
                <a href="https://pomoc.put.poznan.pl">pomoc.put.poznan.pl</a>, mailowo na{' '}
                <a href="mailto:pomoc@put.poznan.pl">pomoc@put.poznan.pl</a> lub telefonicznie pod numerem{' '}
                <a href="tel:+48616636111">61 663 6111</a>.
            </p>
            <p>
                Szczegółowe informacje dotyczące przetwarzania danych osobowych, plików cookies oraz praw
                użytkowników znajdują się na stronie{' '}
                <Link to="/privacy-policy.html">Polityki Prywatności</Link>.
            </p>
        </section>
    </article>
);

export default ContactPage;
