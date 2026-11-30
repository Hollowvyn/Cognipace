FROM mcr.microsoft.com/playwright:v1.65.1-noble@sha256:766137e2d9caad4744187e53cdc89320ba6f2eb57cff097374020944b44dd0a9

# The browser image ships its own Node. The project requires this exact LTS
# patch; verify the official distribution before using it for the local runner.
RUN curl --fail --silent --show-error --location \
      https://nodejs.org/dist/v24.20.0/node-v24.20.0-linux-x64.tar.gz \
      --output /tmp/node.tar.gz \
    && echo '855d581f8a4eb1a8117e3426de25fe02770592febcfb31369aee1ffbfee9e8ec  /tmp/node.tar.gz' | sha256sum --check --strict \
    && tar --extract --gzip --file /tmp/node.tar.gz --directory /opt \
    && rm /tmp/node.tar.gz

ENV PATH="/opt/node-v24.20.0-linux-x64/bin:${PATH}"
RUN npm install --global npm@11.19.0
WORKDIR /work
