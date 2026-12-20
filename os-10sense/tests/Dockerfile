FROM php:8.3-cli-alpine
RUN apk add --no-cache gettext-dev openssl flock && docker-php-ext-install gettext >/dev/null \
    && mkdir -p /usr/local/bin && ln -sf /usr/bin/openssl /usr/local/bin/openssl \
    && ln -sf /usr/bin/flock /usr/local/bin/flock
