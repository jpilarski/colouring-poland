import React from 'react';
import { Link } from 'react-router-dom';

import { ccConfig as config } from '../../config/ccConfig';

import Categories from '../buildings/components/categories';
import SupporterLogos from '../../components/supporter-logos';
import './welcome.css';

const Welcome = () => (
    <div className="section-body welcome">
        <Categories mode="view" />
        <h1 className="h3">Witamy w Colouring {config.cityName}!</h1>
        <p>
            Colouring {config.cityName} to otwarta, niekomercyjna platforma badawcza gromadząca dane
            przestrzenne o budynkach i strukturze zabudowy. Narzędzie tworzone jest wspólnie przez środowisko
            akademickie, badaczy, studentów oraz instytucje partnerskie. Każda zweryfikowana informacja
            dodana do bazy wspiera analizy urbanistyczne i architektoniczne.
        </p>
        <p>
            Projekt stanowi część międzynarodowego programu{' '}
            <a href="https://colouringcities.org/">Colouring Cities Research Programme (CCRP)</a>,
            zrzeszającego uczelnie i zespoły badawcze rozwijające otwarte, interoperacyjne platformy danych
            o środowisku zabudowanym.
        </p>
        <p>
            Kod źródłowy platformy udostępniany jest na otwartej licencji GNU GPL-3.0 w repozytorium{' '}
            <a href={config.githubURL}>GitHub</a>. Dokumentacja metodologiczna programu CCRP dostępna jest w{' '}
            <a href={config.manualURL}>otwartym podręczniku</a>.
        </p>
        <Link
            to="/view/categories"
            className="btn btn-outline-dark btn-lg btn-block"
        >
            Rozpocznij przeglądanie mapy
        </Link>
        <hr />
        <SupporterLogos />
    </div>
);

export default Welcome;
