import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';

import './header.css';

import { Logo } from './logo';
import { WithSeparator } from './with-separator';
import { useAuth } from '../features/auth/auth-context';
import { ccConfig as config } from '../config/ccConfig';
import { TranslationKey, TranslationParams, useTranslation } from '../i18n';

interface MenuLink {
    to: string;
    text: string;
    external?: boolean;
    disabled?: boolean;
    note?: string;
}

type TranslateFn = (key: TranslationKey, params?: TranslationParams) => string;

function getCurrentMenuLinks(username: string | undefined, t: TranslateFn): MenuLink[][] {
    return [
        [
            ...(
                username != undefined ?
                    [
                        {
                            to: "/my-account.html",
                            text: t('common.nav.account', { username })
                        }
                    ] :
                    [
                        {
                            to: "/login.html",
                            text: t('common.nav.logIn')
                        },
                        {
                            to: "/sign-up.html",
                            text: t('common.nav.signUp')
                        }
                    ]
            )
        ],
        [
            {
                to: "/view/categories",
                text: t('common.nav.viewMaps')
            },
            {
                to: "/edit/categories",
                text: t('common.nav.editMaps')
            },
            {
                to: "/data-extracts.html",
                text: t('common.nav.downloadData')
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki",
                text: t('common.nav.openManual'),
                disabled: false,
                external: true
            },
            {
                to: config.githubURL,
                text: t('common.nav.openCode'),
                external: true
            },
            {
                to: "https://colouringcities.org/impact-studies",
                text: t('common.nav.impactStudies'),
                external: true
            },
        ],
        [
            {
                to: "https://github.com/colouring-cities/manual/wiki/A.-ABOUT",
                text: t('common.nav.aboutCcrp'),
                external: true
            },
            {
                to: config.manualURL,
                text: t('common.nav.aboutProject', { cityName: config.cityName }),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/M3.1-News",
                text: t('common.nav.devNews'),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/How‐to‐use-Platform-Guides",
                text: t('common.nav.howToUse'),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/E1.--DATA",
                text: t('common.nav.dataCategories'),
                external: true
            },
            {
                to: "/contact.html",
                text: t('common.nav.whosInvolved')
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/ETHICAL-FRAMEWORK",
                text: t('common.nav.ethicalFramework'),
                external: true
            }
        ],
        [
            {
                to: "/leaderboard.html",
                text: t('common.nav.topContributors')
            },
            {
                to: config.githubURL + "/discussions",
                text: t('common.nav.techForum'),
                external: true
            },
        ],
        [
            {
                to: "/privacy-policy.html",
                text: t('common.nav.privacyPolicy')
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-contributor--data-user-data-accuracy--ethical-use-agreement",
                text: t('common.nav.contributorAgreement'),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-contributor-code-of-conduct",
                text: t('common.nav.codeOfConduct'),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-equality-diversity-and-inclusion-policy",
                text: t('common.nav.ediPolicy'),
                external: true
            },
            {
                to: "https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-protocols-for-international-academic-partners",
                text: t('common.nav.academicProtocols'),
                external: true
            },
        ],
        [
            {
                to: "/contact.html",
                text: t('common.nav.contact')
            },
        ],
    ];
}

const Menu: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
    const { user } = useAuth();
    const { t } = useTranslation();

    const menuLinkSections = getCurrentMenuLinks(user?.username, t);
    return (
        <WithSeparator separator={<hr />}>
            {menuLinkSections.map((section, idx) =>
                <ul key={`menu-section-${idx}`} className="navbar-nav flex-container">
                    {section.map(item => (
                        <li className='nav-item' key={`${item.to}-${item.text}`}>
                            {
                                item.disabled ?
                                    <LinkStub note={item.note}>{item.text}</LinkStub> :
                                    item.external ?
                                        <ExternalNavLink to={item.to}>{item.text}</ExternalNavLink> :
                                        <InternalNavLink to={item.to} onClick={onNavigate}>{item.text}</InternalNavLink>
                            }
                        </li>
                    ))}
                </ul>
            )}
        </WithSeparator>
    );
};

const InternalNavLink: React.FC<{ to: string; onClick: () => void; children?: React.ReactNode }> = ({ to, onClick, children }) => (
    <NavLink className="nav-link" to={to} onClick={onClick}>
        {children}
    </NavLink>
);

const ExternalNavLink: React.FC<{ to: string; children?: React.ReactNode }> = ({ to, children }) => (
    <a className="nav-link" href={to} target="_blank" rel="noopener noreferrer">
        {children}
    </a>
);

const LinkStub: React.FC<{ note: string; children?: React.ReactNode }> = ({ note, children }) => (
    <a className="nav-link disabled">
        {children}
        <span className="link-note">{note}</span>
    </a>
);

export const Header: React.FC<{
    animateLogo: boolean;
}> = ({ animateLogo }) => {
    const { t } = useTranslation();
    const [collapseMenu, setCollapseMenu] = useState(true);
    const navRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (!collapseMenu && navRef.current) {
            navRef.current.scrollTop = 0;
        }
    }, [collapseMenu]);

    const toggleCollapse = () => setCollapseMenu(!collapseMenu);
    const handleNavigate = () => setCollapseMenu(true);

    return (
        <header className="main-header navbar navbar-light">
            <div className="nav-header">
                <NavLink to="/">
                    <Logo variant={animateLogo ? 'animated' : 'default'} />
                </NavLink>
                <button className="navbar-toggler" type="button"
                    onClick={toggleCollapse} aria-expanded={!collapseMenu} aria-label={t('common.nav.toggleNavigation')}>
                    {t('common.nav.menu')}&nbsp;
                    {
                        collapseMenu ?
                            <span className="navbar-toggler-icon"></span>
                            : <span className="close">&times;</span>
                    }
                </button>
            </div>
            <nav
                ref={navRef}
                aria-hidden={collapseMenu}
                className={collapseMenu ? 'collapse navbar-collapse' : 'navbar-collapse'}
            >
                <Menu onNavigate={handleNavigate}></Menu>
            </nav>
        </header>
    );
}
