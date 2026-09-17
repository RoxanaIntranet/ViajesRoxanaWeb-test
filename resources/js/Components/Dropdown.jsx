import { Transition } from '@headlessui/react';
import { Link } from '@inertiajs/react';
import { createContext, useContext, useState } from 'react';

const DropDownContext = createContext();

const Dropdown = ({ children }) => {
    const [open, setOpen] = useState(false);

    const toggleOpen = () => {
        setOpen((previousState) => !previousState);
    };

    return (
        <DropDownContext.Provider value={{ open, setOpen, toggleOpen }}>
            <div className="relative">{children}</div>
        </DropDownContext.Provider>
    );
};

const Trigger = ({ children }) => {
    const { open, setOpen, toggleOpen } = useContext(DropDownContext);

    return (
        <>
            <div onClick={toggleOpen}>{children}</div>

            {open && (
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => setOpen(false)}
                ></div>
            )}
        </>
    );
};

const Content = ({
    align = 'right',
    width = '48',
    dropUp = false,
    contentClasses = 'py-1 bg-white',
    children,
}) => {
    const { open, setOpen } = useContext(DropDownContext);

    let alignmentClasses = dropUp ? 'origin-bottom' : 'origin-top';

    if (align === 'left') {
        alignmentClasses = dropUp
            ? 'ltr:origin-bottom-left rtl:origin-bottom-right start-0'
            : 'ltr:origin-top-left rtl:origin-top-right start-0';
    } else if (align === 'right') {
        alignmentClasses = dropUp
            ? 'ltr:origin-bottom-right rtl:origin-bottom-left end-0'
            : 'ltr:origin-top-right rtl:origin-top-left end-0';
    }

    let widthClasses = '';

    if (width === '48') {
        widthClasses = 'w-48';
    } else if (width === '56') {
        widthClasses = 'w-56';
    } else if (width === '80') {
        widthClasses = 'w-80';
    } else if (width === '96') {
        widthClasses = 'w-96';
    }

    const positionClasses = dropUp ? 'bottom-full mb-2' : 'mt-2';

    return (
        <>
            <Transition
                show={open}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="transition ease-in duration-75"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
            >
                <div
                    className={`absolute z-50 ${positionClasses} rounded-lg shadow-lg ${alignmentClasses} ${widthClasses}`}
                    onClick={() => setOpen(false)}
                >
                    <div
                        className={
                            `overflow-hidden rounded-lg ring-1 ring-black/5 ` +
                            contentClasses
                        }
                    >
                        {children}
                    </div>
                </div>
            </Transition>
        </>
    );
};

const itemBaseClass =
    'flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm leading-5 transition duration-150 ease-in-out focus:outline-none';

const DropdownLink = ({ className = '', icon = null, children, ...props }) => {
    return (
        <Link
            {...props}
            className={`${itemBaseClass} text-gray-700 hover:bg-gray-50 focus:bg-gray-50 ${className}`}
        >
            {icon && <span className="shrink-0 text-gray-400">{icon}</span>}
            <span>{children}</span>
        </Link>
    );
};

const DropdownButton = ({ className = '', icon = null, children, ...props }) => {
    return (
        <button
            type="button"
            {...props}
            className={`${itemBaseClass} text-gray-700 hover:bg-gray-50 focus:bg-gray-50 ${className}`}
        >
            {icon && <span className="shrink-0 text-gray-400">{icon}</span>}
            <span>{children}</span>
        </button>
    );
};

Dropdown.Trigger = Trigger;
Dropdown.Content = Content;
Dropdown.Link = DropdownLink;
Dropdown.Button = DropdownButton;

export default Dropdown;
